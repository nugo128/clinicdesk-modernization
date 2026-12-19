// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
angular.module('clinicDesk').controller('ClientsController', ['$scope', '$location', 'clientService',
    function ($scope, $location, clientService) {
        $scope.search = '';
        $scope.clients = [];
        $scope.loading = true;

        $scope.load = function () {
            $scope.loading = true;
            clientService.list($scope.search).then(function (res) {
                $scope.clients = res.data;
                $scope.loading = false;
                // jQuery DOM work inside a controller.
                $('#clientCount').text(res.data.length + ' found');
            }, function () {
                $scope.loading = false;
                ClinicDesk.showAlert('danger', 'Could not load clients.');
            });
        };

        $scope.open = function (c) { $location.path('/clients/' + c.Id); };
        $scope.formatDate = function (s) { return s ? s.substr(0, 10) : ''; };
        $scope.load();
    }]);
